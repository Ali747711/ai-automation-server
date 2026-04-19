import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { NotFoundError, ExternalServiceError } from '../common/errors';
import type { UpdateProfileDto } from './dto/update-profile.schema';

// The untyped Supabase schema resolves table Row/Update to `never`.
// Until we generate Database types, widen the client inside this service
// so writes compile. Reads still return the declared `Profile` shape.
type UntypedTable = {
  update: (payload: Record<string, unknown>) => {
    eq: (
      column: string,
      value: unknown,
    ) => {
      select: (cols: string) => {
        maybeSingle: () => Promise<{
          data: Profile | null;
          error: { message: string } | null;
        }>;
      };
    };
  };
};

export interface Profile {
  id: string;
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

const PROFILE_COLUMNS =
  'id, user_id, full_name, avatar_url, created_at, updated_at';

@Injectable()
export class ProfilesService {
  constructor(private readonly supabase: SupabaseService) {}

  async getByUserId(userId: string): Promise<Profile> {
    const { data, error } = await this.supabase.client
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      throw new ExternalServiceError(
        `Failed to load profile: ${error.message}`,
        'supabase',
      );
    }
    if (!data) {
      throw new NotFoundError('Profile not found');
    }
    return data as unknown as Profile;
  }

  async update(userId: string, patch: UpdateProfileDto): Promise<Profile> {
    const payload: Record<string, unknown> = {
      ...patch,
      updated_at: new Date().toISOString(),
    };

    const table = this.supabase.client.from(
      'profiles',
    ) as unknown as UntypedTable;
    const { data, error } = await table
      .update(payload)
      .eq('user_id', userId)
      .select(PROFILE_COLUMNS)
      .maybeSingle();

    if (error) {
      throw new ExternalServiceError(
        `Failed to update profile: ${error.message}`,
        'supabase',
      );
    }
    if (!data) {
      throw new NotFoundError('Profile not found');
    }
    return data;
  }
}
