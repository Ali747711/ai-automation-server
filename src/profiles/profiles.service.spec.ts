import { ProfilesService, type Profile } from './profiles.service';
import { SupabaseService } from '../supabase/supabase.service';
import { NotFoundError, ExternalServiceError } from '../common/errors';

type MaybeSingleResult = {
  data: Profile | null;
  error: { message: string } | null;
};

function buildSelectChain(result: MaybeSingleResult) {
  const maybeSingle = jest.fn().mockResolvedValue(result);
  const eq = jest.fn().mockReturnValue({ maybeSingle });
  const select = jest.fn().mockReturnValue({ eq });
  return { select, eq, maybeSingle };
}

function buildUpdateChain(result: MaybeSingleResult) {
  const maybeSingle = jest.fn().mockResolvedValue(result);
  const select = jest.fn().mockReturnValue({ maybeSingle });
  const eq = jest.fn().mockReturnValue({ select });
  const update = jest.fn().mockReturnValue({ eq });
  return { update, eq, select, maybeSingle };
}

function buildSupabase(fromImpl: (table: string) => unknown): SupabaseService {
  const from = jest.fn().mockImplementation(fromImpl);
  return { client: { from } } as unknown as SupabaseService;
}

const SAMPLE_PROFILE: Profile = {
  id: 'profile-1',
  user_id: 'user-1',
  full_name: 'Ada Lovelace',
  avatar_url: null,
  created_at: '2026-04-20T00:00:00.000Z',
  updated_at: '2026-04-20T00:00:00.000Z',
};

describe('ProfilesService', () => {
  describe('getByUserId', () => {
    it('returns the profile row for the authenticated user', async () => {
      const chain = buildSelectChain({
        data: SAMPLE_PROFILE,
        error: null,
      });
      const supabase = buildSupabase((table) => {
        expect(table).toBe('profiles');
        return { select: chain.select };
      });

      const service = new ProfilesService(supabase);
      await expect(service.getByUserId('user-1')).resolves.toEqual(
        SAMPLE_PROFILE,
      );
      expect(chain.eq).toHaveBeenCalledWith('user_id', 'user-1');
    });

    it('throws NotFoundError when no row is returned', async () => {
      const chain = buildSelectChain({ data: null, error: null });
      const supabase = buildSupabase(() => ({ select: chain.select }));
      const service = new ProfilesService(supabase);
      await expect(service.getByUserId('user-1')).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });

    it('throws ExternalServiceError on a Supabase error', async () => {
      const chain = buildSelectChain({
        data: null,
        error: { message: 'connection reset' },
      });
      const supabase = buildSupabase(() => ({ select: chain.select }));
      const service = new ProfilesService(supabase);
      await expect(service.getByUserId('user-1')).rejects.toBeInstanceOf(
        ExternalServiceError,
      );
    });
  });

  describe('update', () => {
    it('sends only the provided fields plus a fresh updated_at', async () => {
      const chain = buildUpdateChain({
        data: { ...SAMPLE_PROFILE, full_name: 'Ada L.' },
        error: null,
      });
      const supabase = buildSupabase((table) => {
        expect(table).toBe('profiles');
        return { update: chain.update };
      });

      const service = new ProfilesService(supabase);
      await service.update('user-1', { full_name: 'Ada L.' });

      const calls = chain.update.mock.calls as unknown[][];
      const callArg = calls[0][0] as Record<string, unknown>;
      expect(callArg.full_name).toBe('Ada L.');
      expect(callArg.avatar_url).toBeUndefined();
      expect(typeof callArg.updated_at).toBe('string');
      expect(chain.eq).toHaveBeenCalledWith('user_id', 'user-1');
    });

    it('scopes the update by user_id', async () => {
      const chain = buildUpdateChain({ data: SAMPLE_PROFILE, error: null });
      const supabase = buildSupabase(() => ({ update: chain.update }));
      const service = new ProfilesService(supabase);

      await service.update('user-1', { full_name: 'Ada' });
      expect(chain.eq).toHaveBeenCalledWith('user_id', 'user-1');
    });

    it('throws NotFoundError when the update affects no rows', async () => {
      const chain = buildUpdateChain({ data: null, error: null });
      const supabase = buildSupabase(() => ({ update: chain.update }));
      const service = new ProfilesService(supabase);
      await expect(
        service.update('user-1', { full_name: 'Ada' }),
      ).rejects.toBeInstanceOf(NotFoundError);
    });

    it('throws ExternalServiceError on a Supabase error', async () => {
      const chain = buildUpdateChain({
        data: null,
        error: { message: 'constraint violation' },
      });
      const supabase = buildSupabase(() => ({ update: chain.update }));
      const service = new ProfilesService(supabase);
      await expect(
        service.update('user-1', { full_name: 'Ada' }),
      ).rejects.toBeInstanceOf(ExternalServiceError);
    });
  });
});
