import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';
import { EnvService } from '../config/env.service';
import { ExternalServiceError } from '../common/errors';

export type SupabaseServiceClient = ReturnType<typeof createClient>;

@Injectable()
export class SupabaseService implements OnModuleInit {
  private readonly logger = new Logger(SupabaseService.name);
  private readonly serviceClient: SupabaseServiceClient;

  constructor(private readonly env: EnvService) {
    this.serviceClient = createClient(
      this.env.supabaseUrl,
      this.env.supabaseServiceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      },
    );
  }

  /**
   * Singleton service_role client. Bypasses RLS — every query in backend
   * code MUST include an explicit `user_id` filter (CLAUDE.md section 5).
   */
  get client(): SupabaseServiceClient {
    return this.serviceClient;
  }

  /**
   * Returns a Supabase client whose requests carry the user's JWT, so
   * that RLS policies apply. Use only when RLS-scoped reads are needed
   * from the backend; defaults to the service_role client otherwise.
   */
  createUserScopedClient(jwt: string): SupabaseServiceClient {
    return createClient(this.env.supabaseUrl, this.env.supabaseServiceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        headers: {
          Authorization: `Bearer ${jwt}`,
        },
      },
    });
  }

  async onModuleInit(): Promise<void> {
    const { count, error } = await this.serviceClient
      .from('profiles')
      .select('*', { count: 'exact', head: true });

    if (error) {
      this.logger.error(`Supabase connectivity check failed: ${error.message}`);
      throw new ExternalServiceError(
        'Failed to connect to Supabase',
        'supabase',
      );
    }

    this.logger.log(
      `Connected to Supabase — profiles row count: ${count ?? 0}`,
    );
  }
}
